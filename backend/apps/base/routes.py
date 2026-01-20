# -*- encoding: utf-8 -*-
from flask import render_template, request, jsonify
from flask_login import current_user
from flasgger.utils import swag_from
from apps import db, login_manager
from apps.authentication.forms import LoginForm
from apps.base import blueprint
import re, os
import jwt
from datetime import datetime, timedelta

from apps.base.models import Company, Product, User  # Assure-toi que User est importé

basedir = os.path.abspath(os.path.dirname(__file__))

# JWT secret (should match Hasura config - must be at least 32 characters)
JWT_SECRET = os.environ.get("JWT_SECRET", "myjwtsecretkeyforhasura2024secure123456789")


# ------------------------------
# Home / Default route
# ------------------------------
@blueprint.route('/')
def route_default():
    login_form = LoginForm(request.form)
    if not current_user.is_authenticated:
        return render_template('accounts/login.html', form=login_form)
    return 'API Root - Should return template with active routes'


# ------------------------------
# Helpers
# ------------------------------
def to_pascal_case(s):
    return re.sub(r"(?:^|_)(.)", lambda m: m.group(1).upper(), s)


def has_permission(model, method):
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        return False
    try:
        token = auth_header.split(" ")[1]
        payload = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        request.user_claims = payload["https://hasura.io/jwt/claims"]
        return True
    except Exception:
        return False



# ------------------------------
# JWT Login
# ------------------------------
@blueprint.route("/login", methods=["POST"])
def login():
    data = request.json
    email = data.get("email")
    password = data.get("password")

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid credentials"}), 401

    # Create JWT token with Hasura claims
    exp = datetime.utcnow() + timedelta(days=7)  # Token expires in 7 days
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "exp": exp,
        "iat": datetime.utcnow(),
        "https://hasura.io/jwt/claims": {
            "x-hasura-default-role": "user",
            "x-hasura-allowed-roles": ["user"],
            "x-hasura-user-id": str(user.id),
            "x-hasura-company-id": str(user.company_id) if user.company_id else None
        }
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm="HS256")
    
    # jwt.encode returns bytes in older versions, string in newer versions
    if isinstance(token, bytes):
        token = token.decode('utf-8')

    return jsonify({"token": token, "user": {"id": user.id, "email": user.email, "company_id": user.company_id}})


# ------------------------------
# Company routes
# ------------------------------
@blueprint.route('/company/', endpoint='company-without-id', methods=['GET'])
@swag_from('swagger/company_without_id_specs.yml', endpoint='base_blueprint.company-without-id', methods=['GET'])
@blueprint.route('/company/<int:cmp_id>', endpoint='company-with-id', methods=['GET'])
@swag_from('swagger/company_with_id_specs.yml', endpoint='base_blueprint.company-with-id', methods=['GET'])
@blueprint.route('/company/', endpoint='company-create', methods=['POST'])
@swag_from('swagger/company_create_specs.yml', endpoint='base_blueprint.company-create', methods=['POST'])
def company(cmp_id=None):
    if not has_permission('Company', request.method):
        return "You need to be authenticated", 401

    if request.method == 'GET':
        qs = Company.query
        filter_on_fields = {field for field in request.args if hasattr(Company, field)}
        for field in filter_on_fields:
            qs = qs.filter(getattr(Company, field) == request.args.get(field))
        if cmp_id is not None:
            instance = Company.query.get(cmp_id)
            return jsonify(instance.serialize)
        return jsonify(data=[i.serialize for i in qs.all()])

    if request.method == 'POST' and request.form:
        name = request.form.get('name')
        cmp_instance = Company(name=name)
        db.session.add(cmp_instance)
        db.session.commit()
        return jsonify(cmp_instance.serialize)


# ------------------------------
# Product routes
# ------------------------------
@blueprint.route('/product/', endpoint='product-without-id', methods=['GET'])
@swag_from('swagger/product_without_id_specs.yml', endpoint='base_blueprint.product-without-id', methods=['GET'])
@blueprint.route('/product/<int:product_id>', endpoint='product-with-id', methods=['GET'])
@swag_from('swagger/product_with_id_specs.yml', endpoint='base_blueprint.product-with-id', methods=['GET'])
@blueprint.route('/product/', endpoint='product-create', methods=['POST'])
@swag_from('swagger/product_create_specs.yml', endpoint='base_blueprint.product-create', methods=['POST'])
@blueprint.route('/product/<int:product_id>', endpoint='product-update', methods=['PUT', 'PATCH'])
@swag_from('swagger/product_create_specs.yml', endpoint='base_blueprint.product-update', methods=['PUT', 'PATCH'])
@blueprint.route('/product/<int:product_id>', endpoint='product-delete', methods=['DELETE'])
@swag_from('swagger/product_with_id_specs.yml', endpoint='base_blueprint.product-delete', methods=['DELETE'])
def product(product_id=None):
    if not has_permission('Product', request.method):
        return "You need to be authenticated", 401

    qs = Product.query
    filter_on_fields = {field for field in request.args if hasattr(Product, field)}
    for field in filter_on_fields:
        qs = qs.filter(getattr(Product, field) == request.args.get(field))

    if request.method == 'GET':
        if product_id is not None:
            instance = Product.query.get(product_id)
            return jsonify(instance.serialize)
        return jsonify(data=[i.serialize for i in qs.all()])

    if request.method == 'POST' and request.json:
        product_instance = Product(
            name=request.json.get('name'),
            comment=request.json.get('comment'),
            quantity=request.json.get('quantity'),
            company_id=request.json.get('company_id')
        )
        db.session.add(product_instance)
        db.session.commit()
        return jsonify(product_instance.serialize)

    if request.method in ['PUT', 'PATCH'] and request.json and product_id is not None:
        product_instance = Product.query.get_or_404(product_id)
        product_instance.name = request.json.get('name', product_instance.name)
        product_instance.comment = request.json.get('comment', product_instance.comment)
        product_instance.quantity = request.json.get('quantity', product_instance.quantity)
        db.session.commit()
        return jsonify(product_instance.serialize)

    if request.method == 'DELETE' and product_id is not None:
        product_instance = Product.query.get(product_id)
        if product_instance:
            db.session.delete(product_instance)
            db.session.commit()
            return jsonify({"message": "Product deleted successfully"}), 200
        return jsonify({"message": "Product not found"}), 404


# ------------------------------
# Error handlers
# ------------------------------
@login_manager.unauthorized_handler
def unauthorized_handler():
    return render_template('home/page-403.html'), 403


@blueprint.errorhandler(403)
def access_forbidden(error):
    return render_template('home/page-403.html'), 403


@blueprint.errorhandler(404)
def not_found_error(error):
    return render_template('home/page-404.html'), 404


@blueprint.errorhandler(500)
def internal_error(error):
    return render_template('home/page-500.html'), 500
